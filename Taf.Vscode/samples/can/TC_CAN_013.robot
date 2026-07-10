*** Settings ***
    Documentation        验证 gateway.dbc 中 BrakeMsg.BrakePressure（制动压力）信号值 >= 0
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN BrakeMsg.BrakePressure 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 BrakeMsg.BrakePressure（制动压力）信号值 >= 0
    [Setup]    Run Keywords    Log    [TC_CAN_013] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / BrakeMsg (0x102)
    [Teardown]    Log    [TC_CAN_013] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.BrakeMsg.BrakePressure
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.BrakeMsg}    ${CAN.Gateway.BrakeMsg.BrakePressure}    >= 0
    Log    CAN.Gateway.BrakeMsg.BrakePressure 断言通过: >= 0

*** Keywords ***
