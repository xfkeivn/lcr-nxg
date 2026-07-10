*** Settings ***
    Documentation        验证 gateway.dbc 中 SteerMsg.SteerAngle（方向盘转角）信号值 >= -720
    Library        BuiltIn
    Library        CAN

*** Variables ***

*** Test Cases ***
CAN SteerMsg.SteerAngle 信号验证
    [Tags]    can    dbc    gateway    auto
    [Documentation]    验证 gateway.dbc 中 SteerMsg.SteerAngle（方向盘转角）信号值 >= -720
    [Setup]    Run Keywords    Log    [TC_CAN_017] 准备 CAN 通道 ${CAN.Ch0}    AND    Log    DBC: gateway.dbc / SteerMsg (0x103)
    [Teardown]    Log    [TC_CAN_017] CAN 信号验证完成
    Log    开始验证 CAN.Gateway.SteerMsg.SteerAngle
    Assert Signal    ${CAN.Ch0}    ${CAN.Gateway.SteerMsg}    ${CAN.Gateway.SteerMsg.SteerAngle}    >= -720
    Log    CAN.Gateway.SteerMsg.SteerAngle 断言通过: >= -720

*** Keywords ***
