*** Settings ***
    Documentation        验证 gateway.dbc 中 HVACMsg.BlowerLevel（鼓风机档位）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN HVACMsg.BlowerLevel 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 HVACMsg.BlowerLevel（鼓风机档位）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_056] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / HVACMsg (0x10C)
    [Teardown]    Log    [TC_CAN_056] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.HVACMsg.BlowerLevel
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.HVACMsg}    ${CAN.Gateway.HVACMsg.BlowerLevel}    >= 0
    Log    CAN.Gateway.HVACMsg.BlowerLevel 断言通过: >= 0

*** Keywords ***
