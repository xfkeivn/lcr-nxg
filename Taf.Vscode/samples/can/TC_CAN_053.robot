*** Settings ***
    Documentation        验证 gateway.dbc 中 HVACMsg.SetpointTemp（设定温度）信号值 >= 16
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN HVACMsg.SetpointTemp 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 HVACMsg.SetpointTemp（设定温度）信号值 >= 16
    [Setup]    Run Keywords    Log    [TC_CAN_053] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / HVACMsg (0x10C)
    [Teardown]    Log    [TC_CAN_053] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.HVACMsg.SetpointTemp
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.HVACMsg}    ${CAN.Gateway.HVACMsg.SetpointTemp}    >= 16
    Log    CAN.Gateway.HVACMsg.SetpointTemp 断言通过: >= 16

*** Keywords ***
